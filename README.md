# KASKU — Aplikasi Kasir, Stok & Laba Rugi Sembako

Aplikasi web **Next.js (App Router)** yang dirancang responsif untuk **HP, tablet, laptop, dan desktop**, lengkap dengan:

- **Kasir (POS) + Scan Barcode Kamera**: Menggunakan kamera HP/laptop (native `BarcodeDetector` API dengan fallback `html5-qrcode`) tanpa alat scanner tambahan. Juga mendukung scanner USB/Bluetooth.
- **Metode Pembayaran CASH & QRIS**: Hitung kembalian otomatis untuk tunai dan panel konfirmasi untuk QRIS, plus cetak struk & kirim struk via WhatsApp.
- **Barang Masuk & Barang Keluar**: Catat kulakan/restok, update harga modal, stok opname, serta pencatatan barang rusak/kadaluarsa/hilang yang otomatis masuk sebagai **Kerugian Stok** di laporan laba rugi.
- **Laporan Laba Rugi**: Omzet, HPP (modal barang terjual), Laba Kotor, Biaya Operasional, Kerugian Stok, Laba/Rugi Bersih, perbandingan **CASH vs QRIS**, grafik interaktif, dan export CSV.
- **Siap Deploy ke Vercel + PostgreSQL Gratis** (Neon / Supabase via Drizzle ORM).

---

## Database PostgreSQL Gratis di Vercel

Vercel Postgres lama sudah terintegrasi ke **Vercel Marketplace**. Kamu tetap bisa memakai **PostgreSQL secara GRATIS** di Vercel melalui:

1. **Neon Serverless Postgres** (Direkomendasikan) — Free tier ~0.5–1 GB storage, tidak otomatis pause permanen (hanya sleep & bangun cepat), dan integrasi native di Vercel Marketplace.
2. **Supabase** — Free tier 500 MB database PostgreSQL + Auth/Storage (akan pause jika tidak aktif 7 hari, bisa di-resume manual).

### Langkah Deploy ke Vercel + Neon Gratis

1. Push proyek `kasku` ke repository **GitHub**.
2. Import repository di [Vercel](https://vercel.com).
3. Di dashboard project Vercel, buka **Storage → Browse Marketplace → Neon → Create (Free Plan)**.
   Vercel akan otomatis menambahkan environment variable `DATABASE_URL`.
4. Di komputer lokal, salin `DATABASE_URL` dari dashboard Vercel/Neon ke file `.env.local` (lihat contoh `.env.example`), lalu jalankan:
   ```bash
   npm run db:push
   npm run db:seed   # opsional: muat contoh data produk sembako
   ```
5. Redeploy project di Vercel. Selesai! Semua device (HP, tablet, laptop) langsung sinkron.

> **Tips HP:** Buka URL HTTPS Vercel di Chrome (Android) atau Safari (iPhone) lalu pilih **Tambahkan ke Layar Utama** agar KASKU bisa dibuka seperti aplikasi kasir native. Akses kamera browser otomatis berjalan karena Vercel sudah memakai HTTPS.

---

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Saat dijalankan dalam mode development (`npm run dev`) tanpa `DATABASE_URL`, KASKU otomatis memakai penyimpanan lokal sementara di `.kasku-local/store.json` lengkap dengan contoh produk sembako sehingga kamu bisa langsung mencoba seluruh fitur.
