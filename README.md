# TenderReestr va Tender Analiz — Ishga tushirish va foydalanish qo‘llanmasi

Ushbu tizim bitta **`/home/teddyela/Desktop/Tender`** papkasida birlashtirilgan:
- **`Tender` (asosiy papka):** **TenderReestr** veb-platformasi (`Node.js 22+`, SQLite/PostgreSQL) — Reestr jadvali, Tijorat takliflari (KP), Excel import/eksport hamda "Lotlar tahlili" interfeysi (`3000`-port).
- **`Tender/analiz`:** **Tender Analiz** backend va parserlari (`Python 3.12`, `FastAPI`, `APScheduler`) — `xarid.uzex.uz`, `xt-xarid.uz`, `uzairports.com`, `company.mobi.uz` portallaridan har **15 daqiqada** avtomatik lot yig‘ish (`8000`-port).

---

## 1. Loyihani ishga tushirish (1 ta buyruq bilan)

Endi ikkala serverni alohida yoqish shart emas — **`npm start`** buyrug‘i `3000`-portdagi saytni ham, `8000`-portdagi `Tender Analiz` backendini ham avtomatik birga ishga tushiradi:

```bash
cd /home/teddyela/Desktop/Tender
npm start
```

Muvaffaqiyatli yonganida quyidagi yozuvlar chiqadi:
- `TenderReestr server running at http://0.0.0.0:3000`
- `Tender Analiz backend starting at http://127.0.0.1:8000`
- `Uvicorn running on http://127.0.0.1:8000`

> **Eslatma:** Agar kompyuter yoki terminal qayta yoqilsa, faqat `cd /home/teddyela/Desktop/Tender && npm start` ni ishga tushirish kifoya. To‘xtatish uchun `Ctrl + C` bosing — ikkala server ham toza yopiladi.

---

## 2. Saytga kirish

1. Brauzerda oching: **`http://127.0.0.1:3000`**
2. Kirish ma’lumotlari:
   - **Login:** `Tender`
   - **Parol:** `A.a.a.2006`
3. Tizim **UZ / RU** tillarida ishlaydi (yuqori o‘ng burchakdan almashtiriladi).

---

## 3. Foydalanish qoidalari

### A) "Lotlar tahlili" bo‘limi (Avto-yig‘ish)
1. Yuqori menyudan **"Lotlar tahlili"** bo‘limini oching.
2. Backend har **15 daqiqada** yangi lotlarni avtomatik tekshiradi. Darhol tekshirish uchun **"Hozir yangilash"** tugmasini bosing. Sahifa har 45 soniyada F5 siz avtomatik yangilanib turadi.
3. **Filtrlar** orqali manba (`xarid.uzex.uz`, `xt-xarid.uz`, `Mobiuz`, `Uzbekistan Airports`), bo‘lim (`Тендер`, `Отбор`, `Аукцион`, `Elektron do‘kon`) va holat bo‘yicha saralang.
4. Har bir lotga **holat** (`new`, `reviewing`, `participating`, `ignored`, `won`, `lost`) va **izoh** yozib qo‘yishingiz mumkin.
5. Qiziqtirgan lotda **"Reestrga qo‘shish"** tugmasini bosing, savdo turi (`Тендер` / `Отбор` / `Аукцион`) va **Treyder**ni kiriting — lot darhol Reestrga o‘tadi va qayta yuborilmasligi uchun **`Reestrda #ID ✓`** deb belgilanadi.

### B) "Lotlar reestri" bo‘limi
1. **Yangi lot qo‘shish:** **"+ Yangi lot"** tugmasi orqali qo‘lda lot kiriting.
2. **Tezkor tahrirlash:** Jadvalning o‘zida **Lot holati** (`Новый`, `Подали`, `Подготовка`, `Не подано`, `Отменен`) va **Natija** (`Выигрыш`, `Ожидаем протокол`, `Торг не состоялся`, `Перевыставили`, `Проигрыш`) ni 1 bosishda o‘zgartiring.
3. **Tahrirlash / Nusxalash / O‘chirish:** Har bir qator oxiridagi tugmalar orqali lotni tahrirlash, qayta qo‘yilganda nusxalash yoki o‘chirish mumkin.
4. **Excel bilan ishlash:**
   - **Exceldan yuklash:** Excel jadvalidan A–I ustunlarni nusxalab (`Ctrl+C`) maydonga tashlang (`Ctrl+V`) yoki `.csv` fayl yuklang.
   - **Excelga eksport:** **"Excelga eksport"** tugmasi barcha reestrni `.csv` fayl ko‘rinishida yuklab beradi.

### C) Tijorat takliflari (KP) bilan ishlash
1. Reestr jadvalidagi **`KP / Takliflar`** ustunida **`+ KP`** (yoki KP soni) tugmasini bosing.
2. Yetkazib beruvchi, kontakt, taklif narxi va valyutani (`UZS`, `USD`, `RUB`, `EUR`) kiriting. Xorijiy valyuta tanlanganda **Kurs** maydoni ochiladi va so‘mdagi qiymat avtomatik hisoblanadi.
3. KP faylini (**PDF, Excel, Word, rasm — max 4 MB**) yuklang yoki Google Drive / Telegram havolasini kiriting.
4. Eng qulay taklifni **"Asosiy (tanlangan) KP"** deb belgilang — tizim lotdagi taklif summasi bilan KP narxi orasidagi **Marja / Foyda**ni avtomatik hisoblab ko‘rsatadi.

---

## 4. Xatoliklar chiqsa (Troubleshooting)

- **`Tender Analiz serveriga ulanib bo‘lmadi (http://127.0.0.1:8000): fetch failed`**
  1-terminalda `uvicorn` serveri ishlamayapti. Yuqoridagi **1-terminal** buyrug‘ini ishga tushiring.
- **`Error: listen EADDRINUSE ... 3000` (yoki `8000`)**
  Port allaqachon band. Eski jarayonni to‘xtatib qayta yoqing:
  ```bash
  pkill -f "node server.mjs"
  pkill -f "uvicorn app.main:app"
  ```
- **Online deploy (Netlify):** Batafsil ko‘rsatma [DEPLOY.md](./DEPLOY.md) faylida keltirilgan.
