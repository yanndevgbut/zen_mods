# ZEN MODS

Katalog aplikasi dan game dengan Admin Console, menggunakan Next.js dan Supabase. Referensi desain dan prototipe awal disimpan lokal.

## Jalankan lokal

Butuh Node.js 22+ dan npm. Salin `.env.example` ke `.env.local`, lalu isi URL proyek dan publishable key Supabase. Jangan masukkan PAT atau secret key ke env publik.

```bash
npm ci
npm run dev
```

- Storefront: http://localhost:3000
- Admin Console: http://localhost:3000/admin

## Supabase dan Google OAuth

1. Untuk proyek Supabase baru, jalankan migrasi dari `supabase/migrations/`. Jangan jalankan ulang migrasi yang sudah tercatat. Tidak ada seed data demo.
2. Buat OAuth Client jenis Web application di Google Cloud. Tambahkan `https://<project-ref>.supabase.co/auth/v1/callback` sebagai Authorized redirect URI.
3. Aktifkan Google di Supabase **Authentication → Sign In / Providers**. Masukkan Google Client ID dan Client Secret di dashboard Supabase, bukan di GitHub atau chat.
4. Pada Supabase **URL Configuration**, gunakan Site URL `https://zenmods.vercel.app` dan allowlist `https://zenmods.vercel.app/auth/callback` serta `http://localhost:3000/auth/callback` untuk pengujian lokal.
5. Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` di Vercel, lalu deploy ulang. OAuth hanya menerima origin produksi dan localhost yang telah ditentukan di kode.
6. Setelah login pertama, pilih **ID pengguna yang benar** dari Supabase Authentication dan jalankan perintah berikut melalui SQL Editor untuk memberi akses admin. Jangan memberikan role ini ke akun lain tanpa verifikasi.

```sql
update public.profiles
set role = 'Super Admin'
where id = '<id-pengguna-yang-terverifikasi>'::uuid;
```

Katalog publik hanya menampilkan entri `Live`. File APK, statistik unduhan, dan pengaturan yang belum punya backend tidak disimulasikan.

```bash
npm run lint
npm run typecheck
npm run build
```

Font: Plus Jakarta Sans, SIL Open Font License, lihat `src/app/fonts/OFL.txt`.
