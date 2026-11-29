# ZEN MODS

Preview katalog aplikasi dan game serta Admin Console. Referensi desain dan prototipe awal disimpan lokal, tidak disertakan di repositori.

## Jalankan lokal

Butuh Node.js 22+ dan npm.

```bash
npm ci
npm run dev
```

- Storefront: http://localhost:3000
- Admin Console: http://localhost:3000/admin

```bash
npm run lint
npm run typecheck
npm run build
```

## Batas preview

Data dan perubahan demo tersimpan di browser, bukan di server. Perubahan status katalog lokal memengaruhi storefront pada origin yang sama. Unduhan, akun, trafik, uptime, SHA-256, dan pengaturan sistem tidak terhubung ke layanan produksi. Jangan masukkan data pribadi atau kredensial ke Admin Console demo; rute demo belum dilindungi autentikasi.

Supabase belum diaktifkan. `src/lib/supabase/` dan `supabase/migrations/` menyiapkan integrasi tahap berikutnya. Sebelum rilis publik, aktifkan Auth dan pemeriksaan role di server, verifikasi kebijakan database, dan siapkan distribusi APK sah dengan URL sementara dari bucket privat.

Preview bisa dideploy sebagai proyek Next.js di Vercel tanpa variabel lingkungan Supabase. Gunakan Deployment Protection untuk preview yang aksesnya perlu dibatasi.

Font: Plus Jakarta Sans, SIL Open Font License, lihat `src/app/fonts/OFL.txt`.
