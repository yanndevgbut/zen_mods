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
4. Pada Supabase **URL Configuration**, gunakan Site URL `https://zenxofc.my.id` dan tambahkan Redirect URL `https://zenxofc.my.id/auth/callback`. Tambahkan `http://localhost:3000/auth/callback` hanya jika pengujian lokal diperlukan. Callback Google Cloud tetap mengarah ke Supabase seperti pada langkah 2.
5. Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` di Vercel. Set `APP_ORIGIN=https://zenxofc.my.id` pada environment **Production**, lalu deploy ulang. Login dan logout hanya menerima origin produksi tersebut atau `http://localhost:3000`. Jika `APP_ORIGIN` tidak diset, origin produksi tetap `https://zenmods.vercel.app`.
   Setelah login, akses admin, dan logout lulus di domain baru, arahkan domain lama ke domain utama. Sesi lama tidak ikut pindah; pengguna perlu login ulang.
6. Setelah login pertama, pilih **ID pengguna yang benar** dari Supabase Authentication dan jalankan perintah berikut melalui SQL Editor untuk memberi akses admin. Jangan memberikan role ini ke akun lain tanpa verifikasi.

```sql
update public.profiles
set role = 'Super Admin'
where id = '<id-pengguna-yang-terverifikasi>'::uuid;
```

### MFA Super Admin

Admin masuk dengan Google, lalu membuka `/admin` untuk mendaftarkan authenticator TOTP atau memasukkan kode enam digit yang berubah otomatis. Jika tidak bisa memindai QR, buka opsi **Gunakan kunci penyiapan**, lalu tambahkan kunci sebagai akun berbasis waktu di aplikasi authenticator. Jangan bagikan QR, kunci penyiapan, atau kode. Tidak ada PIN statis yang disimpan di aplikasi.

Untuk rollout, pastikan TOTP tersedia di Supabase Auth dan akun Super Admin memiliki faktor terverifikasi sebelum menerapkan `20261201064525_admin_mfa.sql`. Jika belum ada faktor, deploy antarmuka MFA terlebih dahulu, selesaikan pendaftaran, lalu aktifkan migrasi. Migrasi mewajibkan sesi `aal2` di RLS dan RPC admin, termasuk pengubahan paket. Jika perangkat hilang, pulihkan faktor lewat administrator Supabase setelah memverifikasi identitas pemilik; jangan melonggarkan aturan database.

Katalog publik hanya menampilkan entri `Live`. Statistik unduhan dan pengaturan yang belum punya backend tidak disimulasikan.

## Cloudflare Turnstile

1. Tambahkan widget **Managed** di Cloudflare Turnstile dan izinkan hostname `zenxofc.my.id`.
2. Di Vercel **Production**, isi `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, dan `SUPABASE_SECRET_KEY`. Jangan beri awalan `NEXT_PUBLIC_` pada secret key. Jangan bagikan nilai secret di chat atau GitHub.
3. Jadwalkan migrasi database dan deploy dalam satu jendela pemeliharaan. Terapkan migrasi baru sebelum mengalihkan trafik ke deploy baru. Versi lama tidak bisa membuat Request Mod atau menyelesaikan unduhan setelah migrasi diterapkan.
4. Uji login Google, Request Mod, dan unduhan Free/VIP setelah deploy. Formulir menolak token yang tidak valid, kedaluwarsa, atau tidak cocok dengan hostname dan aksi. Tanpa konfigurasi Turnstile, kedua formulir tidak bisa dikirim di produksi.

Turnstile melindungi formulir ZEN MODS; pengaturan ini tidak mengaktifkan CAPTCHA pada API Auth Supabase. Untuk pengembangan `http://localhost:3000`, kedua variabel Turnstile bisa dikosongkan. Request Mod tetap memerlukan Supabase server key lokal.

## Mode pemeliharaan dan moderasi akun

Di **Admin → Pengaturan**, aktifkan atau matikan mode pemeliharaan. Buka konfigurasi untuk mengubah judul, pesan, dan perkiraan selesai. Saat aktif, situs publik menampilkan pemberitahuan pemeliharaan dan tidak menerbitkan link unduhan baru. URL eksternal atau signed URL yang sudah diterbitkan tidak bisa ditarik kembali oleh mode ini. Jalur pemulihan `/auth/admin-login` tetap tersedia untuk Super Admin dengan Google, Turnstile, dan MFA.

Di **Admin → Pengguna**, Super Admin dapat memblokir akun sampai ban dicabut atau menghapus akun secara permanen. Hapus akun juga menghapus data terkait sesuai relasi database, termasuk rating, Request Mod, dan pesan Inbox. Unduhan eksternal yang sudah dibagikan tidak ikut dicabut.

Pembuatan mod baru meminta kode authenticator untuk setiap penyimpanan. Edit mod yang sudah ada tetap memakai sesi MFA Super Admin.

Terapkan migrasi `maintenance_mode`, `user_moderation`, lalu `catalog_creation_mfa` sebelum mengalihkan trafik ke deploy baru. Tanpa RPC status pemeliharaan, deploy baru menolak akses publik untuk menjaga mode pemeliharaan. Setelah migrasi pembuatan mod aktif, deploy lama tidak bisa menambah mod lewat RPC lama.

Uji rilis di staging dengan akun uji:

1. Nyalakan mode pemeliharaan. Pastikan beranda, login publik, dan unduhan mengembalikan `503`, termasuk untuk akun dengan sesi lama. Verifikasi Super Admin masih bisa membuka pengaturan dan mematikan mode.
2. Blokir akun biasa yang sudah login. Pastikan sesi lama tidak bisa mengunduh atau mengubah data akun, login ulang ditolak, dan cabut ban memulihkan akses. Uji penghapusan dengan akun uji terpisah; jangan gunakan akun produksi.
3. Coba tambah mod dengan kode MFA salah, lalu kode valid. Pastikan hanya percobaan valid yang membuat entri, dan edit entri biasa tetap berfungsi.

## Rilis aplikasi

Di **Admin → Update Apps**, pilih aplikasi, isi versi, label rilis (**Update**, **Fix Bug**, atau label kustom), dan link Free/VIP. Kode authenticator baru diperlukan setiap kali menerbitkan rilis. Nomor versi yang sama boleh dipakai untuk perbaikan; tiap rilis punya ID sendiri.

Migrasi `20261201103000_app_releases.sql` menyimpan versi katalog yang ada sebagai versi awal. Tombol unduh membuka pilihan versi jika tersedia lebih dari satu rilis. Backend memilih link dari rilis yang dipilih sesuai plan akun. URL unduhan eksternal yang sudah diterbitkan tetap dapat disalin dan dibagikan.

Terapkan migrasi sebelum mengalihkan trafik ke deploy baru; versi aplikasi yang sudah punya rilis tambahan dikelola lewat **Update Apps**, bukan lewat edit metadata katalog. Di staging, verifikasi versi awal dan versi terbaru dengan akun Free dan VIP, penolakan kode MFA yang salah, dan penolakan ID rilis dari aplikasi lain. Periksa juga banner tanpa URL memakai latar bawaan.

## Rating mod

Pengunjung melihat rata-rata dan jumlah penilaian pada mod `Live`. Akun login dapat memberikan satu rating 1–5 bintang per mod lewat bagian **Rating Mod**. Rating yang sudah dikirim tidak bisa diubah. Data rating per akun tidak dipublikasikan.

## Paket Free dan VIP

- Akun dan entri katalog mulai dari `Free`. Super Admin bisa mengubah paket akun di **Admin → Pengguna** dan akses aplikasi di **Tambah/Edit Mod**. Paket akun tidak mengubah role admin.
- Unduhan baru diatur lewat link Free/VIP, bukan path APK. APK lama yang sudah aktif tetap memakai bucket privat **apks**.
- Set `SUPABASE_SECRET_KEY` di environment server Vercel agar backend bisa memproses Request Mod, memilih link unduhan, dan menerbitkan signed URL untuk APK privat. Gunakan secret baru jika key lama pernah terekspos, jangan beri awalan `NEXT_PUBLIC_`, dan jangan commit nilainya.
- Semua unduhan memerlukan login. Aplikasi VIP boleh muncul di katalog publik, tetapi hanya akun VIP yang bisa mendapatkan URL unduh. URL bertanda tangan untuk APK privat berlaku 60 detik dan bisa digunakan siapa pun yang memegangnya sampai kedaluwarsa. Perubahan paket memblokir URL baru, bukan URL yang sudah diterbitkan.
- Card **Dashboard VIP** muncul di profil akun VIP. Rute `/vip` mengarahkan pengunjung dan akun Free ke beranda.

### Link unduhan eksternal

- **Upload ke MediaFire** ada tepat di bawah **Antrean Request**. Khusus Super Admin dengan MFA. Setelah upload, salin link berbagi ke kolom **Link VIP**. Upload tidak menerbitkan rilis.
- Untuk mengaktifkan uploader, jalankan migrasi `20261202100000_mediafire_staging.sql`, lalu atur `MEDIAFIRE_EMAIL`, `MEDIAFIRE_PASSWORD`, dan `SUPABASE_SECRET_KEY` di server. `MEDIAFIRE_FOLDER_KEY` opsional (bawaan `myfiles`). Pastikan batas file di Supabase Storage setidaknya 50 MiB. Browser mengirim APK langsung ke bucket privat, bukan lewat request Vercel. Server mengirimnya ke MediaFire dalam request terpisah dan mencoba menghapus salinan sementara setelah diproses. Bersihkan objek staging yang tertinggal karena tab ditutup atau fungsi terputus secara berkala (hapus objek berumur lebih dari 24 jam melalui Storage API atau dasbor).
- Isi **Link Free** dan **Link VIP** saat menambah atau mengedit aplikasi atau menerbitkan rilis. Secara bawaan, Link Free menerima HTTPS dari `sfl.gl` dan `move2link.co`. Jika `DOWNLOAD_FREE_HOSTS` sudah diset di Vercel, nilainya menggantikan daftar bawaan. Tambahkan hostname persis dari shortlink ke daftar yang ada, pisahkan dengan koma, tanpa `https://` atau path, lalu deploy ulang. Jika variabel sengaja diisi kosong, link eksternal Free dinonaktifkan. Link VIP tetap hanya menerima HTTPS di `mediafire.com` atau `www.mediafire.com`.
- Server memilih link berdasarkan paket akun. Akun Free tidak menerima link VIP, dan tidak bisa mengunduh aplikasi khusus VIP. Link kosong atau tidak valid menghasilkan **Unduhan belum tersedia**, kecuali fallback APK privat diaktifkan dan tersedia. Aplikasi lama yang belum punya konfigurasi link tetap memakai APK privat yang sudah ditautkan.
- Link publik dari penyedia eksternal dapat dibagikan setelah pengguna menerimanya. Gunakan APK privat jika akses file perlu benar-benar dibatasi.

## Kategori katalog

Super Admin membuat, mengganti nama, dan menghapus kategori lewat **Admin → Kategori**. Penggantian nama ikut memperbarui aplikasi terkait. Pindahkan aplikasi ke kategori lain sebelum menghapus kategori yang sedang dipakai.

## Inbox

Super Admin mengirim pesan ke satu akun lewat **Admin → Pesan**. Pengguna membuka **Inbox** di sebelah kiri foto profil. Pesan ditandai dibaca saat dibuka. Jumlah belum dibaca diperbarui saat halaman dimuat ulang atau setelah membuka pesan; belum ada notifikasi real-time atau balasan.

```bash
npm run lint
npm run typecheck
npm run build
```

Font: Plus Jakarta Sans, SIL Open Font License, lihat `src/app/fonts/OFL.txt`.
