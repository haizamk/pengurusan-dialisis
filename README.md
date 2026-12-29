# Pengurusan Pesakit Dialisis

Aplikasi web pengurusan pesakit hemodialisis berasaskan **Next.js 16 (standalone)**, **PostgreSQL 16**, **storan volum kekal**, dan **OpenRouter AI**, sedia dijalankan sendiri (self-hosted) melalui **Docker / Coolify**.

> **Penafian keselamatan klinikal:** Analisis makmal dan petunjuk pemakanan dalam aplikasi ini hanya untuk tujuan rujukan pesakit dan pusat dialisis. Ia tidak menggantikan nasihat doktor atau pakar nefrologi dan tidak menetapkan atau mengubah dos ubat.

## Seni Bina

- **Aplikasi & API:** Next.js 16.4.2 (`output: "standalone"`) pada port `3000` dengan Route Handlers teresahkan (`HttpOnly` cookie sesi `ppd_session`, kata laluan di-hash dengan `scrypt`).
- **Pangkalan Data:** PostgreSQL 16 kendiri (`pg`). Skema dan migrasi disimpan dalam [`db/migrations/001_init.sql`](db/migrations/001_init.sql) dan dijalankan secara automatik oleh [`db/migrate.mjs`](db/migrate.mjs) semasa kontena bermula.
- **Storan Laporan Makmal:** Fail PDF/JPG/PNG (sehingga 20 MB) disimpan pada volum kekal di laluan `LAB_STORAGE_DIR` (lalai `/data/lab-reports`).
- **AI & Ekstraksi Laporan (OpenRouter):** Menggunakan `OPENROUTER_API_KEY` untuk ekstraksi PDF (plugin `file-parser` dengan enjin `mistral-ocr`) serta analisis laporan makmal (`image_url` untuk JPG/PNG). OCR tempatan (`tesseract.js`) boleh digunakan sebagai sandaran jika diperlukan.

## Pemboleh Ubah Persekitaran

Salin `.env.example` ke `.env.local` (untuk pembangunan tempatan) atau tetapkan pada Coolify:

| Pemboleh Ubah | Penerangan |
| --- | --- |
| `DATABASE_URL` | Rentetan sambungan PostgreSQL 16 (contoh: `postgres://dialisis:...@host:5432/dialisis`) |
| `SESSION_SECRET` | Kunci rawak 64 hex untuk hash token sesi (`openssl rand -hex 32`) |
| `LAB_STORAGE_DIR` | Direktori simpanan fail makmal pada pelayan (produksi: `/data/lab-reports`) |
| `OPENROUTER_API_KEY` | Kunci API OpenRouter untuk ekstraksi PDF/imej dan analisis makmal |
| `OPENROUTER_EXTRACT_MODEL` | Model OpenRouter untuk ekstraksi (lalai: `deepseek/deepseek-v4.1-flash`) |
| `OPENROUTER_ANALYSIS_MODEL` | Model OpenRouter untuk analisis (lalai: `deepseek/deepseek-v4.1-flash`) |
| `OPENROUTER_PDF_ENGINE` | Enjin PDF OpenRouter: `mistral-ocr` (lalai), `cloudflare-ai`, atau `native` |
| `APP_URL` | URL awam aplikasi (pilihan, header `HTTP-Referer` untuk OpenRouter) |
| `COOKIE_SECURE` | `auto` (ikut `x-forwarded-proto`), `true`, atau `false` |
| `PPD_OCR` | `on` atau `off` untuk sandaran OCR tempatan |

## Pembangunan Tempatan

```bash
npm install
npm run migrate   # jalankan migrasi PostgreSQL (jika DATABASE_URL ditetapkan)
npm run dev       # http://localhost:3000
```

## Ujian & Semakan

```bash
npm test
npm run build
npx tsc --noEmit
npm run lint
```

## Deployment di Coolify (Self-Hosted)

1. Cipta sumber **PostgreSQL 16** peribadi (tanpa dedah port `5432` ke awam) dalam projek Coolify.
2. Cipta sumber **Application** daripada repositori ini dengan build pack **Dockerfile** (`/Dockerfile`), port **`3000`**, dan health check **`/api/health`**.
3. Tambah **Persistent Volume** yang dipautkan ke `/data/lab-reports`.
4. Tetapkan pemboleh ubah persekitaran (`DATABASE_URL` menggunakan URL dalaman Docker, `SESSION_SECRET`, `LAB_STORAGE_DIR=/data/lab-reports`, `OPENROUTER_API_KEY`, dan lain-lain).
5. Semasa kontena dimulakan, arahan lalai akan menjalankan:
   ```sh
   node db/migrate.mjs && node server.js
   ```
   Migrasi dijalankan dalam transaksi dengan cubaan semula sambungan sehingga PostgreSQL sedia.

> Tiada repositori berasingan diperlukan untuk PostgreSQL — Coolify mengurus kontena dan volum pangkalan data, manakala fail migrasi SQL disimpan bersama kod aplikasi dalam repositori ini.
