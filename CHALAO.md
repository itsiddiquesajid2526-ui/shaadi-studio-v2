# ▶️ Kaise chalayein — 2 minute

## Option A: yahan hi preview me dekho (sabse easy — kuch install nahi)

Server already chal raha hai. Preview window me ye links kholo:

| Kya dekhna hai | URL |
|---|---|
| Home (invite banao) | `/` |
| Editor | `/studio` |
| Example guest invite | `/i/aarav-shayana` |
| Owner dashboard (replies) | `/dashboard` |
| Share screen (WhatsApp / QR) | `/share` |

> Preview window chhota hai to full screen karo — `/studio` me left panel editor hai, right me phone preview.

---

## Option B: apne computer par chalao (ye tumhare ghar ke laptop/PC par)

**Zaroorat:** sirf Node.js 18+ (https://nodejs.org se download). **Koi npm install nahi chahiye, koi internet nahi chahiye.**

```bash
# 1. folder me jao
cd shaadi-studio

# 2. server chalao
node server.js

# 3. browser me kholo
# http://localhost:3000
```

Bas. Band karne ke liye terminal me `Ctrl + C`.

Port badalna ho:
```bash
PORT=8080 node server.js      # Mac / Linux
set PORT=8080 && node server.js   # Windows CMD
```

---

## 3 steps me apna invite

1. **http://localhost:3000** kholo → naam, date, city bharo → **"Create my invitation — free"**
2. **Studio** me: Design (template/theme/opening) → Content (naam, story, photos, events) → Extras (RSVP questions, guest groups) → autosave khud hota hai
3. **Share** tab → apna link copy karo (`http://localhost:3000/i/naam`) → WhatsApp par bhejo.
   Guests jab RSVP bhejenge, wo **Dashboard** me turant dikhega.

> ⚠️ `localhost` link sirf tumhare computer par khulta hai. Doston ke phone par bhejne ke liye deploy karo (neeche).

---

## Public link banane ke 2 tareeke

**Tareeka 1 — temporary (laptop se, turant):** `SHARE-LINK.bat` double-click (Mac: `SHARE-LINK.command`) → `your url is: https://....loca.lt` link copy karo. Laptop on rehna chahiye.

**Tareeka 2 — permanent (Render, recommended):** neeche "Render" section dekho. Laptop band ho jaye to bhi link chalta rahega, aur RSVPs Upstash free DB me safe rehte hain.

---

## Doston ko bhejne layak live link (free)

Server chahiye (kyunki RSVP save hoti hai). Sabse aasan:

**Render.com**
1. GitHub par ye folder push karo
2. Render → New → Web Service → repo choose
3. Build command: *(khali chhod do)* · Start command: `node server.js`
4. Deploy → `https://shaadi-studio-xxxx.onrender.com` mil jayega
5. `data/` ko persistent disk par mount kar dena (warna restart par replies mit jayengi)

**VPS (₹300/mo)** — `node server.js` ko `pm2` se chalao + Caddy se HTTPS. Sabse stable.

---

## Bar-bar kaam aane wale commands

```bash
node server.js                 # server start
npm run backup                 # database ka backup (data/db.json)
npm i -D jsdom && npm test     # 39-check test suite (server chalu hone par)
```

## Kuch toota lage to

| Problem | Fix |
|---|---|
| `node: command not found` | Node.js install karo (nodejs.org) |
| Port already in use | `PORT=8080 node server.js` |
| Link "not available" | Copy invite paused hai → Studio → Share → toggle on |
| `localhost` par dost ka phone kuch nahi dekh raha | Sahi hai — host karo (upar Render steps) |
| Saara data reset karna | `data/db.json` delete karke server restart |

Poori detail: `README.md`
