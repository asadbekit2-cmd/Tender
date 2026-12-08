# TenderReestr — Online Deploy Qo‘llanmasi

Loyiha **Netlify** (`Netlify Functions` + `Netlify Database`) hamda mahalliy **Node.js 22+** (`node:sqlite`) da ishlashga tayyor.

## 1. Netlify + GitHub orqali deploy (Tavsiya etiladi)

- Konfiguratsiya: `netlify.toml` (`publish = "public"`, `functions = "netlify/functions"`)
- Backend API: `netlify/functions/api.mts` (`/api/*`)
- Ma’lumotlar bazasi: `@netlify/database` (`netlify/database/migrations/20261208191500_init_tender.sql`)
- Muhit o‘zgaruvchilari (Netlify UI > Environment variables):
  - `AUTH_USERNAME` — login (standart: `Tender`)
  - `AUTH_PASSWORD` — parol (secret sifatida saqlanadi)

## 2. Mahalliy ishga tushirish

```bash
npm start
```

Brauzerda oching: `http://localhost:3000`

## 3. Docker / VPS orqali deploy

```bash
docker build -t tender-reestr .
docker run -d \
  --name tender-reestr \
  --restart unless-stopped \
  -p 3000:3000 \
  -v tender_data:/data \
  -e DB_PATH=/data/tender.db \
  -e AUTH_USERNAME=Tender \
  -e AUTH_PASSWORD=<parolingiz> \
  tender-reestr
```
