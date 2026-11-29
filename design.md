# ZEN MODS — Design System & UI Specification (`design.md`)

Dokumen ini menjadi panduan desain resmi untuk **ZEN MODS**, aplikasi web katalog *app & mod store* bergaya modern (terinspirasi dari kepadatan katalog Play Store dan struktur *dark-first* katalog mod). Dokumen ini dirancang agar siap langsung diimplementasikan ke **Next.js (App Router) + Tailwind CSS**.

---

## 1. Filosofi Desain & Aturan Ketat
1. **Dark-First & Solid Colors Only**: Dilarang menggunakan *gradient* (`linear-gradient`, `radial-gradient`, dll.) di seluruh antarmuka. Hierarki visual dibangun murni melalui kontras warna solid antar permukaan (*surface*) dan garis *border* tipis (`1px`).
2. **Zero Emoji**: Dilarang menggunakan emoji Unicode di seluruh UI. Seluruh ikonografi wajib menggunakan **SVG kustom** (*stroke-based* atau *solid geometric*).
3. **Minimalist Top Area**: Header tetap ringkas tanpa *dashboard widget* yang menumpuk. Pengguna langsung disambut oleh *category pills* dan katalog konten.
4. **Native-Like Density & Responsiveness**: Pengalaman di perangkat mobile harus terasa seperti aplikasi *native* (menggunakan *bottom navigation*, *bottom sheet*, dan *horizontal scroll-snap*), sementara di tablet/laptop beradaptasi menjadi *top navigation* dan *centered modal*.

---

## 2. Sistem Warna (Design Tokens)

Seluruh warna didefinisikan sebagai CSS Variables di `app/globals.css` dan dapat diikat ke `tailwind.config.ts`.

| Token | Hex | Kegunaan |
| :--- | :--- | :--- |
| `--bg-base` | `#0E1014` | Latar belakang utama halaman & *topbar* |
| `--bg-surface` | `#161920` | Permukaan kartu (*card*), *modal sheet*, *bottom nav*, *menu group* |
| `--bg-elevated` | `#1F232C` | State *hover* pada menu, *badge* edit avatar, tombol *installed* |
| `--bg-hover` | `#272C37` | State *hover* elemen interaktif sekunder |
| `--border` | `#252A34` | Garis pemisah tipis (`1px solid`) untuk kartu, *divider*, dan *header* |
| `--text-primary` | `#F3F5F8` | Judul utama, nama aplikasi, teks menu aktif |
| `--text-secondary` | `#9AA2B1` | Subjudul, nama developer, kategori, ikon non-aktif |
| `--text-muted` | `#6C7484` | Metadata sekunder (ukuran file, versi, *footer links*) |
| `--accent` | `#3B82F6` | Tombol utama (*Unduh*), *brand icon*, *border* fokus/aktif |
| `--accent-hover` | `#2563EB` | State *hover* tombol utama |
| `--accent-soft` | `#17253D` | Latar belakang *pill* aktif, indikator *bottom nav* aktif, *avatar* |
| `--accent-text` | `#93C5FD` | Teks di atas `--accent-soft` & aksen teks developer |
| `--star` | `#FBBF24` | Ikon bintang rating |
| `--success` | `#10B981` | Ikon centang fitur modifikasi (*checklist*) |
| `--danger` | `#EF4444` | *Badge* angka notifikasi |
| `--cyan` | `#38BDF8` | Ikon khusus menu **ZEN MODS Premium** |

---

## 3. Tipografi

* **Font Utama**: `Plus Jakarta Sans` (Google Fonts / `next/font/google`)
* **Fallback**: `-apple-system, BlinkMacSystemFont, sans-serif`

| Elemen | Ukuran | Weight | Letter Spacing |
| :--- | :--- | :--- | :--- |
| Brand Logo | `1.05rem` (16.8px) | `800` (ExtraBold) | `-0.02em` |
| Hero Banner Title | `1.15rem` (18.4px) | `800` (ExtraBold) | `-0.02em` |
| Section Heading | `1.08rem` (17.2px) | `700` (Bold) | `-0.015em` |
| App Name (Card/List) | `0.88rem – 0.92rem` | `600 – 700` | `0` |
| Profile Menu Item | `0.90rem` (14.4px) | `500 – 600` | `0` |
| Category Pill / CTA | `0.80rem – 0.82rem` | `600 – 700` | `0` |
| Metadata / Subtext | `0.72rem – 0.77rem` | `500` | `0` |

---

## 4. Layout, Spacing & Border Radius

### Dimensi & Container
* **Max Container Width**: `1200px` (`margin: 0 auto`, `padding: 0 16px`)
* **Topbar Height**: `60px` (`position: sticky; top: 0; z-index: 40`)
* **Mobile Bottom Nav Height**: `66px` (`position: fixed; bottom: 0; z-index: 50`)
* **Jarak Antar Section**: `28px` (`gap: 28px`)

### Border Radius
* `--radius-sm`: `10px` (Ikon kecil, item fitur mod)
* `--radius-md`: `16px` (Kartu editor, baris list, ikon medium)
* `--radius-lg`: `22px` (Hero card, Profile menu group, Bottom sheet top corners)
* `--radius-pill`: `999px` (Category pills, tombol Unduh, input pencarian, avatar)

### Breakpoints Responsif
1. **Mobile (`< 768px`)**:
   * Menampilkan `BottomNav` & tombol `mobileSearchTrigger`.
   * Menyembunyikan `desktop-nav` & `desktop-search`.
   * Lebar kartu *carousel*: Hero `88%`, Stacked Column `84%`, Editor `68%`, Compact Icon `88px`.
   * `AppDetailSheet` tampil sebagai *bottom sheet* dari bawah layar.
   * `ProfileModal` tampil *full-screen* (`100% width & height`).
2. **Tablet (`768px – 1023px`)**:
   * Lebar kartu *carousel*: Hero `46%`, Stacked Column `44%`, Editor `38%`.
   * `AppDetailSheet` & `ProfileModal` berubah menjadi *centered modal* (`max-width: 560px` / `460px`, sudut membulat `22px – 26px`).
3. **Desktop / Laptop (`>= 1024px`)**:
   * Menyembunyikan `BottomNav` & `mobileSearchTrigger`.
   * Menampilkan `desktop-nav` & `desktop-search` (`width: 260px`).
   * Lebar kartu *carousel*: Hero `38%`, Stacked Column `31%`, Editor `28%`, Compact Icon `104px`.

---

## 5. Spesifikasi Komponen UI

### 5.1. TopBar (`components/TopBar.tsx`)
* **Kiri**: Logo ikon kotak solid (`32x32px`, `radius: 9px`, `--accent`) + teks `ZEN MODS`.
* **Tengah (Desktop only)**: 4 tab navigasi berbentuk *pill* (`Beranda`, `Aplikasi`, `Game`, `Unduhan`).
* **Kanan**:
  * Input pencarian *pill* (Desktop) atau tombol ikon cari (Mobile).
  * Tombol notifikasi dengan *badge* merah solid (`--danger`).
  * Tombol Avatar (`34x34px`, bulat, border `1.5px solid --accent`) yang memicu `ProfileModal`.

### 5.2. Category Pills (`components/CategoryPills.tsx`)
* Deretan tombol *pill* horizontal (`overflow-x: auto`, scrollbar disembunyikan) dengan ikon SVG `15x15px` di sebelah kiri label.
* State aktif menggunakan latar `--accent-soft`, border `--accent`, dan teks `--accent-text`.

### 5.3. Hero Peeking Carousel (`components/HeroCarousel.tsx`)
* *Horizontal scroll-snap* yang memperlihatkan sebagian kartu berikutnya (*peeking effect*).
* **Bagian Atas**: Banner rasio `16:9` dengan ilustrasi vektor geometris solid (tanpa gradasi) dan judul *tagline* di pojok kiri bawah.
* **Bagian Bawah (Footer)**: Ikon aplikasi (`42x42px`), nama aplikasi, developer + rating, dan tombol `Unduh` (`--accent`) di sisi kanan.

### 5.4. Stacked App List (`components/StackedAppList.tsx`)
* Mengadopsi pola *Disarankan untuk Anda* di Play Store: setiap kolom berisi **3 baris aplikasi bertumpuk** yang digeser secara horizontal, dilengkapi tombol navigasi `<` dan `>` pada *section header*.
* Tiap baris berisi: Ikon `56x56px` (`radius: 14px`), nama aplikasi, kategori + *highlight mod*, serta rating bintang & ukuran file.

### 5.5. Editor's Choice & Popular Icon Strip
* **Editor's Choice**: Kartu *thumbnail* `16:9` diikuti ikon `38x38px` + judul + kategori & rating di bawahnya.
* **Popular Icon Strip**: Deretan ikon *squircle* (`88x88px` di mobile, `104x104px` di desktop) dengan nama terpotong rapi (*ellipsis*) dan rating di bawahnya.

### 5.6. Profile Overlay / Modal (`components/ProfileModal.tsx`)
Dipicu saat mengklik avatar di `TopBar`. Menggunakan struktur vertikal berjarak `12px`:
1. **Top Close Bar**: Tombol silang (`X`) rata kanan.
2. **Account Card** (`radius: 24px`):
   * Avatar besar (`52x52px`) dengan *edit badge* kecil di pojok kanan bawah.
   * Nama pengguna & email.
   * Tombol *chevron* bulat untuk membuka/menutup **Account Switcher** (*accordion*).
3. **Standalone Action Pills** (`radius: 22px`):
   * `Kelola Akun ZEN MODS Anda` (ikon monogram `Z`).
   * `Dapatkan ZEN MODS Premium` (ikon bintang 4 sisi `--cyan`).
4. **Menu Group 1** (`radius: 22px`, dipisahkan `1px solid --border`):
   * `Aplikasi & game mod saya`
   * `Notifikasi & penawaran` (dengan angka *counter* di kanan)
   * `Riwayat Unduhan & Patch`
   * `Daftar Keinginan (Wishlist)`
   * `ZEN Secure`
   * `ZEN Points`
   * `Personalisasi & Akses`
5. **Menu Group 2** (`radius: 22px`):
   * `Setelan (Settings)`
   * `Bantuan & masukan (Help & feedback)`
6. **Footer Links**: `Kebijakan Privasi • Persyaratan Layanan` rata tengah.

### 5.7. App Detail Sheet (`components/AppDetailSheet.tsx`)
* Menampilkan *drag handle* (di mobile), ikon `68x68px`, judul, developer, versi, tombol `Unduh APK` *full-width*, grid metrik 3 kolom (Rating, Ukuran, Kategori), daftar *checklist* fitur modifikasi, dan deskripsi singkat.

### 5.8. Search Overlay & Toast
* **Search Overlay**: Layar penuh dari bawah dengan kolom pencarian aktif otomatis dan daftar hasil *real-time*.
* **Toast**: Notifikasi *pill* kontras tinggi (`--text-primary` background, `--bg-base` text) melayang di bagian bawah layar selama `2.4s`.

---

## 6. Motion & Micro-Interactions

* **Kurva Easing Standar**: `cubic-bezier(0.22, 1, 0.36, 1)` (`--ease-spring`) untuk seluruh transisi *modal*, *sheet*, dan *hover*.
* **Card Hover**: `transform: translateY(-3px)` dengan transisi `0.25s`.
* **List Row Hover**: `transform: translateX(3px)` + latar `--bg-surface`.
* **Button Press Feedback**: `transform: scale(0.92)` hingga `0.95` pada state `:active`.
* **Download Progress Feedback**: Tombol `Unduh` berubah teks persentase (`25%` → `100%`) lalu beralih ke state `Terinstal` (`--bg-elevated`).
* **Account Switcher**: Ikon *chevron* berputar `180deg` saat daftar akun alternatif dibuka.
* **Keyboard Accessibility**: Tombol `Escape` menutup seluruh *modal*, *profile overlay*, dan *search overlay*.

---

## 7. Panduan Migrasi ke Next.js (App Router)

Struktur folder yang direkomendasikan untuk memindahkan preview HTML **ZEN MODS** ke proyek Next.js:

```text
src/
├── app/
│   ├── globals.css          # Design tokens (:root) & utility no-scrollbar
│   ├── layout.tsx           # Load Plus Jakarta Sans via next/font/google
│   └── page.tsx             # Halaman utama katalog (Server/Client composition)
├── components/
│   ├── layout/
│   │   ├── TopBar.tsx
│   │   ├── BottomNav.tsx
│   │   └── CategoryPills.tsx
│   ├── catalog/
│   │   ├── HeroCarousel.tsx
│   │   ├── StackedAppList.tsx
│   │   ├── EditorCarousel.tsx
│   │   └── PopularIconStrip.tsx
│   └── overlays/
│       ├── ProfileModal.tsx
│       ├── AppDetailSheet.tsx
│       ├── SearchOverlay.tsx
│       └── Toast.tsx
├── data/
│   └── mockApps.ts          # Mock data katalog (siap diganti fetch Supabase/API)
└── types/
    └── app.ts               # Interface TypeScript untuk AppItem & UserProfile
