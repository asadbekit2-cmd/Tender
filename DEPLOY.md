# TenderReestr — Online Deploy Qo‘llanmasi

Loyiha **Node.js 22+** (`node:sqlite` bilan, qo‘shimcha paketlarsiz) asosida qurilgan. Barcha lotlar va sessiyalar serverdagi SQLite bazasida (`DB_PATH`) saqlanadi, shuning uchun telefon, noutbuk yoki boshqa qurilmadan kirganda ham doim oxirgi saqlangan ma’lumotlar bilan davom etadi.

## 1. Mahalliy ishga tushirish

```bash
npm start
```

Brauzerda oching: `http://localhost:3000`

## 2. Docker / VPS orqali deploy (Tavsiya etiladi)

Serverdagi ma’lumotlar konteyner yangilanganda ham o‘chib ketmasligi uchun `/data` papkasini volume qilib ulash kerak:

```bash
docker build -t tender-reestr .
docker run -d \
  --name tender-reestr \
  --restart unless-stopped \
  -p 3000:3000 \
  -v tender_data:/data \
  -e DB_PATH=/data/tender.db \
  -e AUTH_USERNAME=Tender \
  -e AUTH_PASSWORD=A.a.a.2006 \
  tender-reestr
```

## 3. Railway / Render / Fly.io orqali deploy

- **Start command:** `node server.mjs` (yoki `Dockerfile`)
- **Port:** `PORT` muhit o‘zgaruvchisini avtomatik oladi (`0.0.0.0:$PORT`)
- **Health check:** `/api/health`
- **Doimiy saqlash (Persistent Volume):** `/data` papkasiga volume ulang va `DB_PATH=/data/tender.db` qilib qo‘ying.
- **Kirish ma’lumotlari:** `AUTH_USERNAME` va `AUTH_PASSWORD` muhit o‘zgaruvchilari orqali istalgan vaqtda o‘zgartirish mumkin (standart: `Tender` / `A.a.a.2006`).
