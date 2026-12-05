# Shaadi Studio v2 — a *working* free wedding invitation app

Wishlys jaisa cinematic invitation platform — lekin **poora working aur poora free**. Koi ₹1,899 / ₹2,999 paywall nahi, koi watermark nahi, koi guest limit nahi.

Ab sirf front-end nahi hai: **real server + real database + real shareable links + real RSVP collection**.

---

## 1. Chalao (30 second)

```bash
cd shaadi-studio
node server.js          # koi npm install nahi chahiye — zero dependencies
```

Phir kholo: **http://localhost:3000**

| Kya | URL |
|---|---|
| Landing + "Create my invitation" | `/` |
| Editor (studio) | `/studio` |
| Owner dashboard (replies, headcount) | `/dashboard` |
| Share screen (WhatsApp / QR / groups) | `/share` |
| Guest invite link | `/i/<your-names>` |
| Example invite (seeded) | `/i/aarav-shayana` |
| Print / PDF card | `/print.html?s=<slug>&t=<token>` |

`PORT=8080 node server.js` se port badal sakte ho. Deploy ke baad wahi app `https://your-domain.com/i/aarav-shayana` par chalta hai.

---

## 2. Ab kya "really working" hai

- **Real links** — `wishlys.com/naam` ki tarah `/i/aarav-shayana`. Har invite ka apna slug, kisi bhi phone/browser me khulta hai.
- **Real database** — `data/db.json` (file-based, atomic writes, no race conditions). RSVP jo guest bhejta hai, server par save hota hai.
- **Real RSVP flow** — guest form submit → server → owner dashboard me turant. Guest count, events, food, song request, message, group — sab capture.
- **Owner dashboard** — replies table, search, filter (coming / can't come), per-event headcount bars, food breakdown, song requests, delete reply, CSV export, link-open counter.
- **Autosave editor** — har edit server par save (700ms debounce); "Saved 3:43 pm" pill; `Cmd/Ctrl+S` bhi chalta hai.
- **Guest groups** — `?g=family` link se guest ko "Invited as · Family" tag, aur reply me group name; dashboard me group-wise copy links.
- **Publish / pause** — toggle off karo to link 403 (paused), data safe.
- **Rename link** — slug badlo; purana link 404 (rename karne se pehle share karna).
- **Photos** — upload karo, browser 1000px tak resize karke base64 bhejta hai → server par save → har guest ko dikhte hain.
- **QR + WhatsApp share + print/PDF card** — sab built-in.
- **Auth** — owner token (HMAC) browser me, Bearer header se API; `/api/me` bina token 401. Public API replies kabhi expose nahi karta.

### Templates & experience
8 free templates (Royal, Pichwai Lotus, Nikah, Cinematic, Classic, Botanical, Editorial, Shaadi Times) · 8 colour themes · 3 openings (gold-foil scratch jo ungli se khulta hai, wax-seal envelope, film fade) · live countdown · event cards with Google Maps directions · gallery · Hindi / Marathi / English · generated shehnai-style ambience (koi licensed music nahi) · print card · no watermark (footer off bhi kar sakte ho).

---

## 3. Files

```
shaadi-studio/
├─ server.js              # HTTP server + JSON API + JSON database (0 deps)
├─ public/
│  ├─ index.html          # the app shell (studio, dashboard, landing)
│  ├─ app.js              # router + editor + dashboard + guest page
│  ├─ invite.js           # the invitation renderer (preview / guest / print)
│  ├─ app.css             # invite styles used by the print page
│  ├─ print.html          # printable phone-sized card
│  └─ img/templates/*.jpg # cover art per template
├─ data/db.json           # your database (auto-created, gitignored)
└─ tests/e2e.js           # 39-check end-to-end suite (jsdom, real server)
```

## 4. API (agar khud integrate karna ho)

| Method | Path | Kya karta hai |
|---|---|---|
| POST | `/api/designs` | invite banao → `{ slug, token }` |
| GET | `/api/designs/:slug` | public invite data (published hone par) |
| PUT | `/api/me` | design save / slug rename / publish (Bearer token) |
| GET | `/api/me` | owner: design + replies + views |
| POST | `/api/designs/:slug/rsvp` | guest RSVP |
| DELETE | `/api/me/rsvp/:id` | reply delete |
| GET | `/api/me/export.csv` | CSV (Bearer header ya `?token=`) |
| GET | `/api/health` | health check |

## 5. Deploy (free)

1. **Render / Railway / Fly.io** — repo push karo, start command `node server.js`, disk mount `/data` par ya `data/` ko persistent volume banao. Free tier me chal jata hai.
2. **VPS** (₹300/mo) — `node server.js` ko pm2/systemd se chalao + Caddy/Nginx reverse proxy HTTPS ke liye.
3. **SQLite/Postgres** chahiye to `db()` / `writeDB()` (server.js me ~40 lines) swap kar do; baaki app same rahega.

> Note: local JSON file hosting (Vercel/Netlify static) par kaam nahi karegi — wahan filesystem read-only hota hai. Server chahiye (Render/Railway/VPS), kyunki RSVP save karna hai.

---

## 5b. Render par deploy — step by step (permanent link)

Free hosting par filesystem reset ho jata hai, isliye RSVPs cloud me rakho (Upstash free DB, 5 min):

**A. Free database banao**
1. https://console.upstash.com → sign up (Google se)
2. **Create Database** → naam `shaadi` → region `Mumbai` ya `Singapore` → Free plan → Create
3. Database kholo → **REST API** section → ye 2 cheezein copy karo:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`

**B. Code GitHub par**
```bash
cd shaadi-studio
git init
git add .
git commit -m "Shaadi Studio"
git branch -M main
git remote add origin https://github.com/<tumhara-username>/shaadi-studio.git
git push -u origin main
```

**C. Render par deploy**
1. https://render.com → sign up with GitHub
2. **New → Web Service** → repo `shaadi-studio` choose karo
3. Settings:
   - Build Command: *(khali chhod do)*
   - Start Command: `node server.js`
   - Instance Type: **Free**
4. **Environment** tab me 3 variables daalo:
   - `UPSTASH_REDIS_REST_URL` = (A se)
   - `UPSTASH_REDIS_REST_TOKEN` = (A se)
   - `EDIT_SECRET` = koi lamba random text (jaise `mera-shaadi-2026-x9f2`)
5. **Create Web Service** → 1–2 min build → link mil jayega: `https://shaadi-studio-xxxx.onrender.com`

**D. Test**
- `https://shaadi-studio-xxxx.onrender.com/` kholo → invite banao
- Apne phone par `.../i/tumhara-naam` kholo — chalega ✅
- Dashboard: `.../dashboard` → RSVP aate dikhenge

> `render.yaml` repo me hai, to Render khud settings pick kar lega (Blueprints → New Blueprint).
> Free plan 15 min inactivity ke baad sula deta hai: pehla open 30–50 sec le sakta hai, phir normal. Shaadi ke din chahiye to $7/mo Starter le lo (optional).

## 6. Data safety

- Backup: `npm run backup` (ya `cp data/db.json data/backup-$(date +%F).json`)
- `data/db.json` me sab kuch plain JSON hai — Excel/Notion me import kar sakte ho.
- Guest ka data sirf aapke server par. Koi third-party analytics nahi.

## 7. Test

```bash
npm i -D jsdom
PORT=3000 TEST_RESET=1 node server.js   # dev-only: enables POST /api/test-reset
npm test                                # 39 checks; test suite khud DB reset karta hai
```

Suite: create → autosave → template/theme/opening → events → groups → public guest page → RSVP → dashboard → CSV → delete → rename → pause → auth guards → persistence. **39/39 pass.** (`tests/visual.js` Playwright se screenshots bhi leta hai, agar browser install ho.)

## 8. FAQ

**Wishlys ka clone hai?** Nahi — independent, from-scratch app jo wahi kaam free karta hai. Kisi paid platform ka code copy nahi kiya. Template cover art sirf thumbnails hain — apni photos/art daal ke replace kar lena.

**Kitne guests?** Unlimited. Koi per-guest charge nahi.

**Multi-user SaaS banane ke liye?** `users` table already DB me hai; owner token ki jagah Clerk/Supabase Auth laga do aur `/api/me` ko user → design map kar do. Baaki sab same.
