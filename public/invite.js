/* =====================================================================
   invite.js — the invitation renderer
   Used by: the studio preview, the public guest page (/i/<slug>),
            the print/PDF view and the dashboard's live preview.
   Pure client-side. No build step.
   ===================================================================== */
(function (global) {
  'use strict';

  const THEMES = {
    ivory:    { name: 'Ivory & gold',    bg: '#fffdf7', fg: '#241d16', acc: '#a9881c', acc2: '#e6cf95', soft: '#f7f0e1' },
    blush:    { name: 'Blush & rose',    bg: '#fff8f5', fg: '#3b2320', acc: '#b4645e', acc2: '#f0c8c3', soft: '#fdeeea' },
    emerald:  { name: 'Emerald & gold',  bg: '#f6fbf7', fg: '#123226', acc: '#1f6b4a', acc2: '#c9d9a0', soft: '#eaf3ec' },
    maroon:   { name: 'Maroon & gold',   bg: '#fff9f4', fg: '#3a1113', acc: '#8c1f26', acc2: '#d9b06a', soft: '#f9ece4' },
    midnight: { name: 'Midnight & gold', bg: '#f7f7fb', fg: '#141a2e', acc: '#2b3a67', acc2: '#c6b98f', soft: '#eef0f7' },
    sage:     { name: 'Sage & cream',    bg: '#fbfdf8', fg: '#22311f', acc: '#5c7a4a', acc2: '#cfd9b4', soft: '#eff4e8' },
    paper:    { name: 'Newsprint',       bg: '#fbf9f2', fg: '#16140f', acc: '#7a1f1f', acc2: '#cbc2ab', soft: '#f2eee3' },
    noir:     { name: 'Noir & white',    bg: '#ffffff', fg: '#0d0d0d', acc: '#111111', acc2: '#b9b9b9', soft: '#f2f2f2' }
  };

  // 20 built-in template arts. `home` is where the couple's names sit on the
  // cover so the art never runs behind (and blurs) the text.
  const TEMPLATES = [
    { id: 'royal',     name: 'Royal',            tag: 'Maroon & gold heritage', cover: '/img/templates/royal.jpg',     home: 'top', ink: 'dark' },
    { id: 'pichwai',   name: 'Pichwai Lotus',    tag: 'Midnight gold-leaf art', cover: '/img/templates/pichwai.jpg',   home: 'top', ink: 'light' },
    { id: 'nikah',     name: 'Nikah',            tag: 'Emerald, Bismillah',     cover: '/img/templates/nikah.jpg',     home: 'top', ink: 'light' },
    { id: 'cinematic', name: 'Cinematic',        tag: 'Full-bleed photo film',  cover: '/img/templates/cinematic.jpg', home: 'top', ink: 'light' },
    { id: 'classic',   name: 'Classic',          tag: 'Symmetry, fine lines',   cover: '/img/templates/classic.jpg',   home: 'top', ink: 'dark' },
    { id: 'botanical', name: 'Botanical',        tag: 'Watercolour leaves',     cover: '/img/templates/botanical.jpg', home: 'top', ink: 'dark' },
    { id: 'editorial', name: 'Editorial',        tag: 'Bold minimal type',      cover: '/img/templates/editorial.jpg', home: 'top', ink: 'dark' },
    { id: 'newspaper', name: 'The Shaadi Times', tag: 'Wedding as front page',  cover: '/img/templates/newspaper.jpg', home: 'top', ink: 'dark' },
    { id: 'haveli',    name: 'Haveli',           tag: 'Rajasthani sandstone',   cover: '/img/templates/haveli.jpg',    home: 'top', ink: 'light' },
    { id: 'marigold',  name: 'Marigold',         tag: 'Genda phool garlands',   cover: '/img/templates/marigold.jpg',  home: 'top', ink: 'light' },
    { id: 'peacock',   name: 'Peacock',          tag: 'Teal & zari gold',       cover: '/img/templates/peacock.jpg',   home: 'bottom', ink: 'light' },
    { id: 'lotus',     name: 'Lotus Pond',       tag: 'Blush & still water',    cover: '/img/templates/lotus.jpg',     home: 'top', ink: 'light' },
    { id: 'temple',    name: 'Temple',           tag: 'Gopuram at golden hour', cover: '/img/templates/temple.jpg',    home: 'top', ink: 'light' },
    { id: 'alpana',    name: 'Alpana',           tag: 'Bengali red & white',    cover: '/img/templates/alpana.jpg',    home: 'bottom', ink: 'light' },
    { id: 'alpona-light', name: 'Alpana Ivory',  tag: 'Rice-paste on ivory',    cover: '/img/templates/alpona-light.jpg', home: 'top', ink: 'dark' },
    { id: 'marble',    name: 'Marble Inlay',     tag: 'Pietra dura, clean',     cover: '/img/templates/marble.jpg',    home: 'top', ink: 'dark' },
    { id: 'velvet',    name: 'Velvet Zardozi',   tag: 'Burgundy & gold thread', cover: '/img/templates/velvet.jpg',    home: 'bottom', ink: 'light' },
    { id: 'tropical',  name: 'Tropical',         tag: 'Palm shade, beach',      cover: '/img/templates/tropical.jpg',  home: 'top', ink: 'light' },
    { id: 'desert',    name: 'Desert Palace',    tag: 'Dunes at sunset',        cover: '/img/templates/desert.jpg',    home: 'top', ink: 'light' },
    { id: 'stars',     name: 'Starlit',          tag: 'Navy sky, moon',         cover: '/img/templates/stars.jpg',     home: 'top', ink: 'light' },
    { id: 'roses',     name: 'Garden Roses',     tag: 'Blush watercolour',      cover: '/img/templates/roses.jpg',     home: 'top', ink: 'dark' },
    { id: 'nikah-nama', name: 'Nikah Nama',      tag: 'Gold border, cream paper', cover: '/img/templates/nikah-nama.jpg', home: 'top',    style: 'nikah', ink: 'dark' },
    { id: 'masjid',    name: 'Masjid at Dusk',   tag: 'Domes, crescent, lanterns', cover: '/img/templates/masjid.jpg',   home: 'bottom', style: 'nikah', ink: 'light' },
    { id: 'geo-gold',  name: 'Emerald Geometry', tag: 'Islamic gold star work',  cover: '/img/templates/geo-gold.jpg',  home: 'top',    style: 'nikah', ink: 'light' },
    { id: 'crescent',  name: 'Crescent Night',   tag: 'Navy, moon, lanterns',    cover: '/img/templates/crescent.jpg',  home: 'bottom', style: 'nikah', ink: 'light' },
    { id: 'arabesque', name: 'Arabesque Marble', tag: 'Carved ivory relief',     cover: '/img/templates/arabesque.jpg', home: 'top',    style: 'nikah', ink: 'dark' },
    { id: 'oud-rose',  name: 'Oud & Roses',      tag: 'Maroon velvet, attar',    cover: '/img/templates/oud-rose.jpg',  home: 'bottom', style: 'nikah' }
  ];

  /* Ceremony style — changes the wording of the invite, not just the picture. */
  const STYLES = [
    { id: 'wedding', name: 'Hindu / general wedding', kicker: 'The Wedding',        nikah: false },
    { id: 'nikah',   name: 'Muslim · Nikah',         kicker: 'Nikah Ceremony',     nikah: true },
    { id: 'walima',  name: 'Muslim · Nikah + Walima', kicker: 'Nikah & Walima',   nikah: true }
  ];

  /* --------- templates the couple uploads themselves ---------
     Stored in localStorage (so they work on the laptop and survive reloads)
     and copied into the design as `customArts` when one is chosen, so guests
     on the public link see the same art. */
  const ART_KEY = 'ss_custom_templates';
  const CUSTOM_LIMIT = 6;
  function getCustom() {
    try {
      const list = JSON.parse(localStorage.getItem(ART_KEY) || '[]');
      return Array.isArray(list) ? list.filter((t) => t && t.id && (t.cover || t.src)) : [];
    } catch (e) { return []; }
  }
  function setCustom(list) {
    try { localStorage.setItem(ART_KEY, JSON.stringify((list || []).slice(0, CUSTOM_LIMIT))); } catch (e) {}
  }
  function addCustom(name, src) {
    const list = getCustom();
    const id = 'my-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    list.unshift({ id, name: (name || 'My art').slice(0, 40), tag: 'Your upload', cover: src, home: 'top', custom: true });
    setCustom(list);
    return id;
  }
  function removeCustom(id) {
    setCustom(getCustom().filter((t) => t.id !== id));
  }
  function allTemplates(design) {
    const mine = getCustom();
    const extra = ((design && design.customArts) || [])
      .filter((t) => t && t.id && (t.cover || t.src) && !mine.some((c) => c.id === t.id));
    return TEMPLATES.concat(getCustom(), extra);
  }

  const OPENINGS = [
    { id: 'foil', name: 'Gold foil scratch' },
    { id: 'seal', name: 'Wax seal envelope' },
    { id: 'film', name: 'Cinematic film fade' }
  ];

  const I18N = {
    en: { the: 'The Wedding', story: 'Our Story', events: 'The Celebrations', gallery: 'Moments', rsvp: 'Kindly RSVP',
      rub: 'Rub the gold to open', tap: 'Tap the seal to open', watch: 'Tap to open', invited: 'You are warmly invited',
      days: 'days', hrs: 'hrs', min: 'min', sec: 'sec', name: 'Your name', guests: 'Guests', diet: 'Food preference',
      song: 'Song request', msg: 'A note for the couple', send: 'Send RSVP', thanks: 'Thank you! Your reply is with us.',
      venue: 'Venue', dir: 'Get directions', yes: 'Will attend', no: "Can't make it", withlove: 'With love',
      coming: 'Coming?', invitee: 'Invited as', rsvpNote: 'Your reply goes straight to the couple.' },
    hi: { the: 'शुभ विवाह', story: 'हमारी कहानी', events: 'कार्यक्रम', gallery: 'यादें', rsvp: 'आपका आशीर्वाद',
      rub: 'खोलने के लिए सोने को रगड़ें', tap: 'मुहर छुएँ और खोलें', watch: 'खोलने के लिए टैप करें', invited: 'आप सादर आमंत्रित हैं',
      days: 'दिन', hrs: 'घंटे', min: 'मिनट', sec: 'सेकंड', name: 'आपका नाम', guests: 'अतिथि संख्या', diet: 'भोजन पसंद',
      song: 'गाने की फरमाइश', msg: 'नव दंपती के लिए संदेश', send: 'आरएसवीपी भेजें', thanks: 'धन्यवाद! आपका उत्तर हमें मिल गया।',
      venue: 'स्थान', dir: 'रास्ता देखें', yes: 'सम्मिलित होंगे', no: 'नहीं आ सकेंगे', withlove: 'सप्रेम',
      coming: 'आ रहे हैं?', invitee: 'आमंत्रित', rsvpNote: 'आपका उत्तर सीधे जोड़े तक पहुँचता है।' },
    mr: { the: 'शुभ विवाह', story: 'आमची गोष्ट', events: 'कार्यक्रम', gallery: 'आठवणी', rsvp: 'आपले आशीर्वाद',
      rub: 'उघडण्यासाठी सोने घासा', tap: 'शिक्का दाबा आणि उघडा', watch: 'उघडण्यासाठी टॅप करा', invited: 'तुम्हांला मनापासून आमंत्रण',
      days: 'दिवस', hrs: 'तास', min: 'मिनिटे', sec: 'सेकंद', name: 'तुमचे नाव', guests: 'पाहुणे', diet: 'जेवणाची आवड',
      song: 'गाण्याची विनंती', msg: 'नवरा-नवरीसाठी संदेश', send: 'आरएसव्हीपी पाठवा', thanks: 'धन्यवाद! तुमचे उत्तर आम्हाला मिळाले.',
      venue: 'ठिकाण', dir: 'मार्ग पहा', yes: 'येणार', no: 'येऊ शकत नाही', withlove: 'प्रेमाने',
      coming: 'येणार का?', invitee: 'आमंत्रित', rsvpNote: 'तुमचे उत्तर थेट जोडप्याकडे पोहोचते.' }
  };

  /* ------------------------------ utils ------------------------------ */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const theme = (k) => THEMES[k] || THEMES.maroon;
  let _designForArts = null;
  const tpl = (k) => allTemplates(_designForArts).find((t) => t.id === k) || TEMPLATES[0];

  function dateBits(iso) {
    if (!iso) return { date: '', day: '', time: '' };
    const d = new Date(iso);
    if (isNaN(d)) return { date: esc(iso), day: '', time: '' };
    return {
      date: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }),
      day: d.toLocaleDateString('en-IN', { weekday: 'long' }),
      time: d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
    };
  }
  function evDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    return isNaN(d) ? esc(iso) : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  }

  /* --------------------------- HTML builder --------------------------- */
  function html(design, opts) {
    opts = opts || {};
    _designForArts = design;
    const th = theme(design.theme);
    const tplObj = tpl(design.template);
    const t = Object.assign({}, I18N[design.lang] || I18N.en);
    const cstyle = design.ceremony || (tplObj.style === 'nikah' ? 'nikah' : 'wedding');
    if (cstyle === 'nikah' || cstyle === 'walima') {
      t.the = design.lang === 'hi' ? 'निकाह' : design.lang === 'mr' ? 'निकाह' : (cstyle === 'walima' ? 'Nikah & Walima' : 'Nikah Ceremony');
    }
    const f = design.fields || {};
    const coverImg = design.cover || tplObj.cover;
    const when = dateBits(design.when);
    const couple = design.couple || { a: '', b: '' };
    const skipCover = !!opts.skipCover;
    const groupName = opts.groupName || '';
    const inline = opts.inline; // inline images (true when used inside the studio preview)

    const photosHTML = (() => {
      const list = (design.photos || []).slice(0, 4);
      const cells = [];
      for (let i = 0; i < 4; i++) {
        const src = list[i] || (design.cover && i === 0 ? design.cover : null);
        cells.push(src ? `<img src="${src}" alt="">` : `<div class="ph">✿</div>`);
      }
      return cells.join('');
    })();

    const ct = design.coverText || {};
    const coverHTML = skipCover ? '' : `
      <div class="cover" data-cover data-home="${esc(tplObj.home || 'top')}"
        data-pos="${esc(ct.pos || tplObj.home || 'top')}"
        data-ink="${esc(ct.color && /^\s*#?(0|1|2|3|4|5|6|7|8|9|a|b|c|d|e|f)/i.test(ct.color) ? 'dark' : (tplObj.ink || 'light'))}"
        style="--cov-color:${esc(ct.color || (tplObj.ink === 'dark' ? '#2a2118' : '#ffffff'))};
               --cov-scale:${Number(ct.scale) || 1};
               --cov-tint:${Number(ct.tint) || 0};
               --cov-tint-color:${esc(ct.tintColor || '#000000')};
               --cov-align:${esc(ct.align || 'center')};
               --cov-font:${esc(ct.font === 'sans' ? 'var(--sans)' : ct.font === 'mono' ? 'var(--mono)' : 'var(--serif)')}">
        <div class="art"></div><div class="veil"></div><div class="tint"></div>
        <div class="c-in">
          <div class="kicker">${(cstyle === 'nikah' || cstyle === 'walima') ? 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ' : esc(t.invited)}</div>
          <div class="nm">${esc(couple.a)}<em>&amp;</em>${esc(couple.b)}</div>
          <div class="dt">${esc(when.day)}${when.date ? ' · ' + esc(when.date) : ''}${design.city ? ' · ' + esc(String(design.city).split(',')[0]) : ''}</div>
          ${design.opening === 'film' || design.opening === 'seal'
            ? `<button class="open-btn" data-open>✦ ${esc(design.opening === 'film' ? t.watch : t.tap)}</button>`
            : `<div style="height:34px"></div>`}
        </div>
        ${design.opening === 'foil' ? `<canvas class="foil" data-foil></canvas><div class="foil-hint">${esc(t.rub)}</div>` : ''}
        ${design.opening === 'seal' ? `<div class="env"><div class="flap"></div><div class="seal">श</div><div class="etxt">${esc(t.tap)}</div></div>` : ''}
      </div>`;

    const eventsHTML = (design.events || []).length ? `
      <div class="sec">
        <div class="orn">✦ ❖ ✦</div>
        <h3>${esc(t.events)}</h3>
        <div style="text-align:left">
        ${(design.events || []).map((ev) => `
          <div class="ev-card">
            <div class="en">${esc(ev.name)}</div>
            <div class="ed">${esc(evDate(ev.date))}${ev.time ? ' · ' + esc(ev.time) : ''}</div>
            <div class="ev-venue">${esc(ev.venue)}${ev.address ? `<br><span style="opacity:.7">${esc(ev.address)}</span>` : ''}</div>
            ${ev.dress ? `<div class="ev-dress">Dress code · ${esc(ev.dress)}</div>` : ''}
            ${ev.venue ? `<a class="dir" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ev.venue + (ev.address ? ', ' + ev.address : ''))}" target="_blank" rel="noopener">${esc(t.dir)} →</a>` : ''}
          </div>`).join('')}
        </div>
      </div>` : '';

    const rsvpHTML = `
      <div class="rsvp">
        <div class="sec" style="padding:22px 0 12px"><div class="orn">✦ ❖ ✦</div><h3>${esc(t.rsvp)}</h3></div>
        <div class="box">
          <form data-rsvp novalidate>
            <div class="fld"><label>${esc(t.name)}</label><input name="name" required placeholder="Full name" autocomplete="name"></div>
            ${f.events && (design.events || []).length ? `
              <div class="fld"><label>Which events?</label>
                <div class="chk" data-evchips>
                  ${(design.events || []).map((e) => `<button type="button" class="on" data-ev="${esc(e.name)}">${esc(e.name)}</button>`).join('')}
                </div>
              </div>` : ''}
            ${f.guests ? `<div class="fld"><label>${esc(t.guests)}</label><input name="guests" type="number" min="1" max="20" value="2" inputmode="numeric"></div>` : ''}
            ${f.diet ? `<div class="fld"><label>${esc(t.diet)}</label>
              <select name="diet"><option>Veg</option><option>Jain</option><option>Non-veg</option><option>Vegan</option></select></div>` : ''}
            ${f.song ? `<div class="fld"><label>${esc(t.song)}</label><input name="song" placeholder="e.g. Gallan Goodiyan"></div>` : ''}
            ${f.message ? `<div class="fld"><label>${esc(t.msg)}</label><textarea name="message" placeholder="Aaashirwad likhiye…"></textarea></div>` : ''}
            <div class="fld"><label>${esc(t.coming)}</label>
              <div class="chk" data-attchips>
                <button type="button" class="on" data-att="yes">${esc(t.yes)}</button>
                <button type="button" data-att="no">${esc(t.no)}</button>
              </div>
            </div>
            <button class="send" type="submit">${esc(t.send)}</button>
            <p style="font-family:var(--sans); font-size:9.5px; color:#8a7a63; text-align:center; margin:9px 0 0; line-height:1.5">${esc(t.rsvpNote)}</p>
          </form>
        </div>
      </div>`;

    return `<div class="inv" style="--bg:${th.bg};--fg:${th.fg};--acc:${th.acc};--acc2:${th.acc2};--soft:${th.soft};--cover:url('${coverImg}')">
      ${groupName ? `<div class="grouptag">${esc(t.invitee)} · ${esc(groupName)}</div>` : ''}
      ${design.music !== false ? `<button class="music show" data-music title="Music">♪</button>` : ''}
      ${coverHTML}
      <div class="hero">
        <div class="kicker">${esc(t.the)}</div>
        <div class="nm">${esc(couple.a)}<span class="amp"> &amp; </span>${esc(couple.b)}</div>
        <div class="dt">${esc(when.day)}${when.date ? ', ' + esc(when.date) : ''}${when.time ? ' · ' + esc(when.time) : ''}${design.city ? '<br>' + esc(design.city) : ''}</div>
        <div class="ct" data-countdown data-when="${esc(design.when || '')}">
          <div><b>--</b><span>${esc(t.days)}</span></div>
          <div><b>--</b><span>${esc(t.hrs)}</span></div>
          <div><b>--</b><span>${esc(t.min)}</span></div>
          <div><b>--</b><span>${esc(t.sec)}</span></div>
        </div>
      </div>
      <div class="band"></div>
      <div class="body">
        ${design.quote ? `<div class="sec" style="padding-bottom:0"><div class="story" style="font-style:italic;font-size:15px">“${esc(design.quote)}”</div></div>` : ''}
        ${design.story ? `<div class="sec"><div class="orn">✦</div><h3>${esc(t.story)}</h3><div class="story">${esc(design.story)}</div></div>` : ''}
        ${eventsHTML}
        <div class="sec" style="padding-bottom:6px"><div class="orn">✦</div><h3>${esc(t.gallery)}</h3></div>
        <div class="gal">${photosHTML}</div>
        ${rsvpHTML}
        <div class="foot">
          <div class="names">${esc(couple.a)} &amp; ${esc(couple.b)}</div>
          ${esc(design.city || '')}${when.date ? ' · ' + esc(when.date) : ''}<br>${esc(t.withlove)} ♡
          ${f.credit ? '<div style="margin-top:8px; opacity:.75">Made with Shaadi Studio · free forever</div>' : ''}
        </div>
      </div>
    </div>`;
  }

  /* --------------------------- interaction --------------------------- */
  // Generates a soothing raga-ish arpeggio with the Web Audio API — no
  // licensing, no audio files, works offline.
  let actx = null, musicTimer = null, musicVol = null, noteIx = 0;
  function startMusic() {
    try {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return false;
      actx = actx || new AC();
      if (actx.state === 'suspended') actx.resume();
      const scale = [0, 2, 4, 7, 9, 12, 9, 7, 4, 2];
      musicVol = musicVol || (() => { const g = actx.createGain(); g.gain.value = 0.055; g.connect(actx.destination); return g; })();
      const play = () => {
        const now = actx.currentTime;
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = noteIx % 4 === 0 ? 'triangle' : 'sine';
        o.frequency.value = 261.63 * Math.pow(2, scale[noteIx % scale.length] / 12);
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.85, now + 0.09);
        g.gain.exponentialRampToValueAtTime(0.001, now + 1.7);
        o.connect(g); g.connect(musicVol);
        o.start(now); o.stop(now + 1.8);
        noteIx++;
      };
      play();
      clearInterval(musicTimer);
      musicTimer = setInterval(play, 640);
      return true;
    } catch (e) { return false; }
  }
  function stopMusic() {
    clearInterval(musicTimer); musicTimer = null;
    if (actx) { try { actx.suspend(); } catch (e) {} }
  }

  function mountFoil(canvas, onDone) {
    if (!canvas) return setTimeout(onDone, 150);
    const parent = canvas.parentElement;
    const w = parent.clientWidth || 360, h = parent.clientHeight || 700;
    const dpr = Math.min(2, global.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return setTimeout(onDone, 150);
    ctx.scale(dpr, dpr);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#e8cf94'); g.addColorStop(.25, '#c9a227'); g.addColorStop(.5, '#f3e3b3');
    g.addColorStop(.75, '#b08d1c'); g.addColorStop(1, '#e2c579');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) {
      ctx.fillStyle = 'rgba(255,255,255,' + (Math.random() * .16) + ')';
      ctx.fillRect(Math.random() * w, Math.random() * h, 1.4, 1.4);
    }
    ctx.save();
    ctx.translate(w / 2, h * .56);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(90,66,12,.6)';
    ctx.font = '600 15px Georgia, serif';
    ctx.fillText('Rub here', 0, 0);
    ctx.font = '11px -apple-system, sans-serif';
    ctx.fillStyle = 'rgba(90,66,12,.45)';
    ctx.fillText('R U B   T O   O P E N', 0, 22);
    ctx.restore();

    let drawing = false, cleared = 0, last = null, finished = false;
    const done = () => {
      if (finished) return; finished = true;
      canvas.style.transition = 'opacity .55s'; canvas.style.opacity = '0';
      setTimeout(onDone, 240);
    };
    const erase = (x, y) => {
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(x, y, 22, 0, 7); ctx.fill(); ctx.restore();
    };
    const pos = (e) => {
      const r = canvas.getBoundingClientRect();
      const p = e.touches ? e.touches[0] : e;
      return { x: p.clientX - r.left, y: p.clientY - r.top };
    };
    const move = (e) => {
      if (!drawing) return;
      const p = pos(e);
      erase(p.x, p.y);
      if (last) for (let i = 1; i <= 4; i++) erase(last.x + (p.x - last.x) * i / 4, last.y + (p.y - last.y) * i / 4);
      last = p; cleared += 900;
      if (cleared / (w * h) > .15) done();
      e.preventDefault();
    };
    canvas.addEventListener('pointerdown', (e) => {
      drawing = true; last = null;
      const p = pos(e); erase(p.x, p.y); cleared += 900;
      if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (err) {} }
    });
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', () => { drawing = false; last = null; });
    canvas.addEventListener('pointercancel', () => { drawing = false; last = null; });
    canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    canvas.addEventListener('click', () => { if (!finished) { finished = true; canvas.style.opacity = '0'; setTimeout(onDone, 220); } });
  }

  /**
   * Wires up an already-inserted invite.
   * opts:
   *   onSubmit(record)  — called with the RSVP payload (required for a real save)
   *   group             — guest-group slug (public page)
   *   skipCover         — start past the opening animation (editor preview)
   *   onOpen            — after the cover is dismissed
   */
  function mount(root, opts) {
    opts = opts || {};
    const q = (s) => root.querySelector(s);
    const cover = q('[data-cover]');
    let opened = !!opts.skipCover;

    const reveal = () => {
      if (!cover || opened) return;
      opened = true;
      cover.classList.add('gone');
      setTimeout(() => { cover.style.display = 'none'; }, 820);
      if (opts.onOpen) opts.onOpen();
    };

    if (cover) {
      if (opts.skipCover) cover.style.display = 'none';
      else if (q('[data-foil]')) mountFoil(q('[data-foil]'), reveal);
      else {
        const btn = q('[data-open]');
        const seal = q('.seal');
        if (seal) seal.addEventListener('click', reveal);
        if (btn) btn.addEventListener('click', reveal);
        if (!btn && !seal) setTimeout(reveal, 1200);
      }
    }

    // countdown
    const cds = q('[data-countdown]');
    let cdTimer = null;
    if (cds && opts.when !== null) {
      const whenIso = opts.when || cds.getAttribute('data-when') || (opts.design && opts.design.when) || '';
      const target = new Date(whenIso).getTime() || 0;
      const tick = () => {
        const diff = target - Date.now();
        const v = [
          Math.max(0, Math.floor(diff / 86400000)),
          Math.max(0, Math.floor(diff / 3600000) % 24),
          Math.max(0, Math.floor(diff / 60000) % 60),
          Math.max(0, Math.floor(diff / 1000) % 60)
        ];
        const b = cds.querySelectorAll('b');
        b.forEach((el, i) => { el.textContent = v[i]; });
      };
      tick(); cdTimer = setInterval(tick, 1000);
    }

    // music
    const mb = q('[data-music]');
    let playing = false;
    if (mb) {
      mb.addEventListener('click', () => {
        playing = !playing;
        mb.classList.toggle('on', playing);
        mb.classList.toggle('spin', playing);
        if (playing) { if (!startMusic()) { playing = false; mb.classList.remove('on', 'spin'); } }
        else stopMusic();
      });
    }

    // RSVP
    const form = q('[data-rsvp]');
    if (form) {
      let attending = 'yes';
      const attWrap = q('[data-attchips]');
      if (attWrap) attWrap.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-att]'); if (!b) return;
        attending = b.dataset.att;
        Array.from(attWrap.children).forEach((c) => c.classList.toggle('on', c === b));
      });
      const evWrap = q('[data-evchips]');
      if (evWrap) evWrap.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-ev]'); if (!b) return;
        b.classList.toggle('on');
      });

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const rec = {
          name: String(fd.get('name') || '').trim(),
          attending: attending,
          events: evWrap ? Array.from(evWrap.querySelectorAll('.on')).map((b) => b.dataset.ev) : [],
          guests: Number(fd.get('guests') || 1) || 1,
          diet: String(fd.get('diet') || ''),
          song: String(fd.get('song') || '').trim(),
          message: String(fd.get('message') || '').trim(),
          group: opts.group || ''
        };
        if (!rec.name) { if (opts.onError) opts.onError('Please add your name'); return; }
        const btn = form.querySelector('.send');
        if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
        try {
          if (opts.onSubmit) await opts.onSubmit(rec);
          form.parentElement.innerHTML = `<div class="thanks"><div style="font-size:26px;color:var(--acc)">❦</div>` +
            `<p style="margin:8px 0">${esc((I18N[opts.lang] || I18N.en).thanks)}</p>` +
            `<p style="font-family:var(--sans);font-size:10.5px;color:#8a7a63">${esc(opts.coupleLabel || '')}</p></div>`;
        } catch (err) {
          if (btn) { btn.disabled = false; btn.textContent = 'Try again'; }
          if (opts.onError) opts.onError(err.message || 'Could not send — check your connection');
        }
      });
    }

    return { destroy() { clearInterval(cdTimer); stopMusic(); }, reveal };
  }

  global.Invite = { THEMES, TEMPLATES, OPENINGS, I18N, STYLES, html, mount, theme, tpl, esc,
    getCustom, setCustom, addCustom, removeCustom, allTemplates, CUSTOM_LIMIT };
})(typeof window !== 'undefined' ? window : globalThis);
