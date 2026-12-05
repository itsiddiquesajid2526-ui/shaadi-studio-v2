/* Real-browser smoke test + screenshots (Chromium).
   Needs: npm i -D playwright && npx playwright install --with-deps chromium
   Run with the server up: node tests/visual.js */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:3000';
const OUT = __dirname + '/shots';
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.screenshot({ path: OUT + '/1-landing.png' });

  await page.fill('#createForm [name="a"]', 'Aarav');
  await page.fill('#createForm [name="b"]', 'Shayana');
  await page.fill('#createForm [name="when"]', '2026-12-14T19:30');
  await page.fill('#createForm [name="city"]', 'Mumbai, Maharashtra');
  await page.click('#createForm button[type=submit]');
  await page.waitForSelector('.tpl');
  await page.waitForTimeout(900);
  await page.screenshot({ path: OUT + '/2-studio.png' });

  await page.click('[data-tab="content"]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/3-content.png' });

  await page.click('[data-tab="design"]');
  await page.click('[data-tpl="pichwai"]');
  await page.click('[data-theme="emerald"]');
  await page.waitForTimeout(600);
  await page.screenshot({ path: OUT + '/4-design-pichwai.png' });
  await page.click('[data-tpl="royal"]');
  await page.click('[data-theme="maroon"]');
  await page.waitForTimeout(700);

  const slug = await page.evaluate(() => localStorage.getItem('ss_last_slug'));
  const phone = await browser.newPage({ viewport: { width: 420, height: 880 }, isMobile: true, hasTouch: true });
  phone.on('pageerror', (e) => errors.push('guest pageerror: ' + e.message));
  await phone.goto(`${BASE}/i/${slug}`, { waitUntil: 'networkidle' });
  await phone.waitForTimeout(900);
  await phone.screenshot({ path: OUT + '/5-guest-cover.png' });

  // scratch the gold foil
  const box = await phone.locator('[data-foil]').boundingBox();
  if (box) {
    await phone.mouse.move(box.x + 40, box.y + box.height * 0.45);
    await phone.mouse.down();
    for (let i = 0; i <= 30; i++) {
      await phone.mouse.move(box.x + 40 + (box.width - 80) * (i / 30), box.y + box.height * 0.45 + Math.sin(i / 3) * 60);
    }
    await phone.mouse.up();
  }
  await phone.waitForTimeout(1200);
  await phone.screenshot({ path: OUT + '/6-guest-opened.png' });

  await phone.evaluate(() => window.scrollTo(0, 1400));
  await phone.waitForTimeout(400);
  await phone.screenshot({ path: OUT + '/7-guest-events.png' });

  await phone.evaluate(() => { window.scrollTo(0, document.querySelector('[data-rsvp]').getBoundingClientRect().top + window.scrollY - 40); });
  await phone.waitForTimeout(300);
  await phone.screenshot({ path: OUT + '/8-guest-rsvp.png' });
  await phone.fill('[data-rsvp] [name="name"]', 'Rohit Sharma');
  await phone.fill('[data-rsvp] [name="guests"]', '4');
  await phone.fill('[data-rsvp] [name="song"]', 'Kesariya');
  await phone.fill('[data-rsvp] [name="message"]', 'Congratulations both of you!');
  await phone.click('[data-rsvp] .send');
  await phone.waitForSelector('.thanks', { timeout: 15000 });
  await phone.screenshot({ path: OUT + '/9-guest-thanks.png' });

  await page.goto(BASE + '/#/dashboard', { waitUntil: 'networkidle' });
  await page.waitForSelector('.stats');
  await page.waitForTimeout(700);
  await page.screenshot({ path: OUT + '/10-dashboard.png' });
  console.log('dashboard shows guest:', (await page.textContent('.dash')).includes('Rohit Sharma'));

  await page.goto(BASE + '/#/share', { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await page.screenshot({ path: OUT + '/11-share.png' });

  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, storageState: await page.context().storageState() });
  const mob = await ctx.newPage();
  await mob.goto(BASE + '/#/studio', { waitUntil: 'networkidle' });
  await mob.waitForTimeout(900);
  await mob.screenshot({ path: OUT + '/12-mobile-studio.png' });
  await mob.evaluate(() => document.body.classList.add('preview-open'));
  await mob.waitForTimeout(400);
  await mob.screenshot({ path: OUT + '/13-mobile-preview.png' });

  console.log('errors:', errors.length ? errors.slice(0, 8) : 'none');
  await browser.close();
})();
